package com.valleylog.live;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;

import com.valleylog.farm.FarmService;
import com.valleylog.farm.FarmUpdatedEvent;

/** 스냅샷이 커밋되면 농장의 새 상태를 구독자에게 보낸다. */
@Component
class FarmUpdateBroadcaster {

    private final FarmService farms;
    private final SimpMessagingTemplate messaging;

    FarmUpdateBroadcaster(FarmService farms, SimpMessagingTemplate messaging) {
        this.farms = farms;
        this.messaging = messaging;
    }

    @TransactionalEventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    void onFarmUpdated(FarmUpdatedEvent event) {
        messaging.convertAndSend(FarmTopics.forFarm(event.farmId()), farms.view(event.farmId()));
    }
}
