package com.example.controller;

import com.example.model.ChatMessage;
import com.example.model.MessageType;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

import java.time.LocalDateTime;

@Controller
public class ChatController { //message processing

    @MessageMapping("/chat.sendMessage")
    @SendTo("/topic/public")
    public ChatMessage sendMessage(@Payload ChatMessage chatMessage) {
        // Set timestamp
        chatMessage.setTimestamp(LocalDateTime.now());
        System.out.println("📨 Message from " + chatMessage.getSender() + ": " + chatMessage.getContent());
        
        return chatMessage;
    }

    /**
     * Xử lý khi user join vào chat
     * 
     * Client gửi đến: /app/chat.addUser
     * Server broadcast đến: /topic/public
     * 
     * @param chatMessage Thông tin user join
     * @param headerAccessor Header accessor để lưu username vào session
     * @return Thông báo user đã join
     */
    @MessageMapping("/chat.addUser")
    @SendTo("/topic/public")
    public ChatMessage addUser(@Payload ChatMessage chatMessage,
                                SimpMessageHeaderAccessor headerAccessor) {
        // Lưu username vào WebSocket session
        // Sẽ dùng khi user disconnect
        headerAccessor.getSessionAttributes().put("username", chatMessage.getSender());
        
        // Set mesage type and timestamp
        chatMessage.setType(MessageType.JOIN);
        chatMessage.setTimestamp(LocalDateTime.now());
        
        System.out.println("✅ User joined: " + chatMessage.getSender());
        
        return chatMessage;
    }

    @GetMapping("/")
    public String index() {
        return "forward:/index.html";
    }
}