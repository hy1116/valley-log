package com.valleylog.catalog;

/**
 * 게임 메뉴의 "특별 아이템 및 능력"에 있는 것 하나.
 *
 * @param unlock 얻었는지 게임이 어디를 보는지
 * @param key    메일 플래그, 이벤트 id 또는 통계 이름
 * @param shared 호스트가 얻으면 모든 농부가 얻는다
 */
public record Power(String id, String name, Group group, Unlock unlock, String key, boolean shared) implements CatalogEntry {

    public enum Group {
        ITEM, BOOK, MASTERY
    }

    public enum Unlock {
        MAIL, EVENT,
        /** 통계가 1 이상. 책은 읽으면, 마스터리는 배우면 늘어난다. */
        STAT
    }
}
