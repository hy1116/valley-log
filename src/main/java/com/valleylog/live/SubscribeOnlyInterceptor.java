package com.valleylog.live;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;

/**
 * 브라우저는 농장 토픽을 구독만 할 수 있다. SEND 프레임은 거절한다. 단순 브로커에서는 클라이언트가
 * 농장을 보는 모두에게 가짜 갱신을 보낼 수 있기 때문이다.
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
