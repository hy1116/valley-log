package com.valleylog.live;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;

/**
 * Browsers may only subscribe to farm topics. SEND frames are rejected: with the simple broker a client
 * could otherwise publish fake updates to everyone watching a farm.
 */
class SubscribeOnlyInterceptor implements ChannelInterceptor {

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(message);
        StompCommand command = accessor.getCommand();
        if (command == StompCommand.SEND) {
            throw new MessageDeliveryException(message, "Clients cannot send messages");
        }
        if (command == StompCommand.SUBSCRIBE && !FarmTopics.isFarmTopic(accessor.getDestination())) {
            throw new MessageDeliveryException(message, "Unknown destination: " + accessor.getDestination());
        }
        return message;
    }
}
