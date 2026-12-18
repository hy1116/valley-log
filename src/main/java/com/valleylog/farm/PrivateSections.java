package com.valleylog.farm;

import java.time.Clock;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * 주인이 비공개로 돌린 탭. 농장 주소를 아는 사람이어도 주인으로 확인된 브라우저가 아니면 그 탭의 데이터를 받지 못한다.
 * 화면에서만 숨기지 않고 서버가 보내지 않는다.
 */
@Component
public class PrivateSections {

    public static final String STORAGE = "storage";
    public static final String MODS = "mods";
    public static final String GOALS = "goals";

    /** 비공개로 돌릴 수 있는 탭, 화면의 순서. */
    public static final List<String> ALL = List.of(GOALS, STORAGE, MODS);

    private final JdbcClient jdbc;
    private final FarmOwners owners;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    PrivateSections(JdbcClient jdbc, FarmOwners owners, ApplicationEventPublisher events, Clock clock) {
        this.jdbc = jdbc;
        this.owners = owners;
        this.events = events;
        this.clock = clock;
    }

    /** 농장이 없으면 빈 목록. */
    @Transactional(readOnly = true)
    public List<String> of(UUID farmId) {
        return jdbc.sql("SELECT private_sections FROM farms WHERE id = ?").param(farmId)
                .query((rs, i) -> Arrays.asList((String[]) rs.getArray(1).getArray())).optional()
                .map(sections -> ALL.stream().filter(sections::contains).toList())
                .orElse(List.of());
    }

    /** 이 브라우저에 보여 주지 않을 탭. 주인이면 빈 목록. */
    @Transactional(readOnly = true)
    public List<String> hiddenFrom(UUID farmId, String ownerToken) {
        List<String> sections = of(farmId);
        return sections.isEmpty() || owners.isOwner(farmId, ownerToken) ? List.of() : sections;
    }

    /** @param sections {@link #ALL}에 있는 것만. 부르는 쪽에서 확인했다 */
    @Transactional
    public void set(UUID farmId, Collection<String> sections, String ownerToken) {
        owners.require(farmId, ownerToken);
        String[] stored = ALL.stream().filter(sections::contains).toArray(String[]::new);
        jdbc.sql("UPDATE farms SET private_sections = ? WHERE id = ?").params(stored, farmId).update();
        events.publishEvent(new FarmUpdatedEvent(farmId, clock.instant()));
    }
}
