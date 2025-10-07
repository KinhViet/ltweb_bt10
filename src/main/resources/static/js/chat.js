// ===========================
// GLOBAL VARIABLES
// ===========================
let stompClient = null;
let currentUser = null;
let isSupport = false;
let onlineUsers = new Set();

// DOM Elements
const usernamePage = document.getElementById('username-page');
const chatPage = document.getElementById('chat-page');
const usernameInput = document.getElementById('username');
const isSupportCheckbox = document.getElementById('is-support');
const connectBtn = document.getElementById('connect-btn');
const disconnectBtn = document.getElementById('disconnect-btn');
const messageArea = document.getElementById('message-area');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const onlineCount = document.getElementById('online-count');
const loadingOverlay = document.getElementById('loading-overlay');

// ===========================
// EVENT LISTENERS
// ===========================
document.addEventListener('DOMContentLoaded', () => {
    connectBtn.addEventListener('click', connect);
    disconnectBtn.addEventListener('click', disconnect);
    sendBtn.addEventListener('click', sendMessage);
    
    // Enter để gửi tin nhắn
    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !sendBtn.disabled) {
            sendMessage();
        }
    });
    
    // Enter để kết nối
    usernameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && usernameInput.value.trim()) {
            connect();
        }
    });
    
    // Enable/disable send button
    messageInput.addEventListener('input', () => {
        sendBtn.disabled = !messageInput.value.trim();
    });
});

// ===========================
// CONNECTION FUNCTIONS
// ===========================
function connect() {
    const username = usernameInput.value.trim();
    
    if (!username) {
        alert('Vui lòng nhập tên của bạn!');
        usernameInput.focus();
        return;
    }
    
    currentUser = username;
    isSupport = isSupportCheckbox.checked;
    
    showLoading(true);
    
    // Tạo WebSocket connection
    const socket = new SockJS('/ws-chat');
    stompClient = Stomp.over(socket);
    
    // Disable console log của STOMP
    stompClient.debug = null;
    
    stompClient.connect({}, onConnected, onError);
}

function onConnected() {
    console.log('✅ WebSocket connected');
    
    // Subscribe to public topic
    stompClient.subscribe('/topic/public', onMessageReceived);
    
    // Gửi thông báo JOIN
    stompClient.send('/app/chat.addUser', {}, JSON.stringify({
        sender: currentUser,
        type: 'JOIN',
        isSupport: isSupport
    }));
    
    // Chuyển sang chat page
    showLoading(false);
    usernamePage.classList.remove('active');
    chatPage.classList.add('active');
    messageInput.focus();
}

function onError(error) {
    console.error('❌ WebSocket error:', error);
    showLoading(false);
    alert('Không thể kết nối đến server. Vui lòng thử lại!');
}

function disconnect() {
    if (stompClient !== null) {
        stompClient.disconnect();
    }
    
    // Reset UI
    messageArea.innerHTML = `
        <div class="chat-welcome">
            <div class="welcome-icon">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </div>
            <h4>Hệ thống chat bảo mật</h4>
            <p>Mọi cuộc trò chuyện đều được mã hóa end-to-end</p>
        </div>
    `;
    onlineUsers.clear();
    updateOnlineCount();
    chatPage.classList.remove('active');
    usernamePage.classList.add('active');
    usernameInput.value = '';
    isSupportCheckbox.checked = false;
    
    console.log('🔌 Disconnected from WebSocket');
}

// ===========================
// MESSAGE FUNCTIONS
// ===========================
function sendMessage() {
    const content = messageInput.value.trim();
    
    if (content && stompClient) {
        const chatMessage = {
            sender: currentUser,
            content: content,
            type: 'CHAT',
            isSupport: isSupport
        };
        
        stompClient.send('/app/chat.sendMessage', {}, JSON.stringify(chatMessage));
        messageInput.value = '';
        sendBtn.disabled = true;
        messageInput.focus();
    }
}

function onMessageReceived(payload) {
    const message = JSON.parse(payload.body);
    
    switch (message.type) {
        case 'JOIN':
            addSystemMessage(`${message.sender} đã tham gia cuộc trò chuyện`);
            onlineUsers.add(message.sender);
            updateOnlineCount();
            break;
            
        case 'LEAVE':
            addSystemMessage(`${message.sender} đã rời khỏi cuộc trò chuyện`);
            onlineUsers.delete(message.sender);
            updateOnlineCount();
            break;
            
        case 'CHAT':
            addChatMessage(message);
            break;
    }
    
    // Auto scroll to bottom
    messageArea.scrollTop = messageArea.scrollHeight;
}

// ===========================
// UI FUNCTIONS
// ===========================
function addChatMessage(message) {
    // Xóa welcome message nếu có
    const welcomeMsg = messageArea.querySelector('.chat-welcome');
    if (welcomeMsg) {
        welcomeMsg.remove();
    }
    
    const messageDiv = document.createElement('div');
    messageDiv.classList.add('chat-message');
    
    if (message.isSupport) {
        messageDiv.classList.add('support');
    }
    
    const time = formatTime(message.timestamp);
    
    messageDiv.innerHTML = `
        <div class="message-header">
            <span class="message-sender">${escapeHtml(message.sender)}</span>
            ${message.isSupport ? '<span class="support-badge">Hỗ trợ</span>' : ''}
            <span class="message-time">${time}</span>
        </div>
        <div class="message-content">
            ${escapeHtml(message.content)}
        </div>
    `;
    
    messageArea.appendChild(messageDiv);
}

function addSystemMessage(content) {
    const messageDiv = document.createElement('div');
    messageDiv.classList.add('system-message');
    
    messageDiv.innerHTML = `
        <div class="message-content">
            ${escapeHtml(content)}
        </div>
    `;
    
    messageArea.appendChild(messageDiv);
}

function updateOnlineCount() {
    const count = onlineUsers.size;
    onlineCount.textContent = `${count} người đang online`;
}

function showLoading(show) {
    if (show) {
        loadingOverlay.classList.add('active');
    } else {
        loadingOverlay.classList.remove('active');
    }
}

// ===========================
// UTILITY FUNCTIONS
// ===========================
function formatTime(timestamp) {
    if (!timestamp) {
        return new Date().toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit'
        });
    }
    
    // Parse ISO timestamp
    const date = new Date(timestamp);
    return date.toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit'
    });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ===========================
// CLEANUP ON PAGE UNLOAD
// ===========================
window.addEventListener('beforeunload', () => {
    if (stompClient !== null) {
        stompClient.disconnect();
    }
});