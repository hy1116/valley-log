package com.valleylog.catalog;

/**
 * @param id   접두사 없는 아이템 id(예: 복어는 "128")
 * @param type 물고기를 얻는 방법. 어떤 물고기를 도감에 셀지 정할 때 쓴다
 */
public record Fish(String id, String name, FishType type) implements CatalogEntry {

    public enum FishType {
        /** 낚싯대로 잡는다. */
        ROD,
        /** 통발로 잡는다. */
        CRAB_POT,
        /** 원래의 전설 물고기 다섯 마리 중 하나. */
        LEGENDARY,
        /** "Extended Family" 퀘스트의 전설 물고기. 도감에는 필요 없다. */
        LEGENDARY_FAMILY
    }

    /** 이 물고기를 잡으면 낚시 도감(낚시의 달인 업적)에 세는지. */
    public boolean countsTowardCollection() {
        return type != FishType.LEGENDARY_FAMILY;
    }
}
