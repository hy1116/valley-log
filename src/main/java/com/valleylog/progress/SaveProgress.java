package com.valleylog.progress;

import java.util.List;
import java.util.Map;

import com.valleylog.farm.FarmSnapshot.BuildingsData;
import com.valleylog.farm.FarmSnapshot.GameDate;
import com.valleylog.farm.FarmSnapshot.GiantCropGroup;
import com.valleylog.farm.FarmSnapshot.GoldenWalnutData;
import com.valleylog.farm.FarmSnapshot.ItemStorage;
import com.valleylog.farm.FarmSnapshot.ModCrop;
import com.valleylog.farm.FarmSnapshot.PlantedCrop;
import com.valleylog.farm.FarmSnapshot.PlantedFruitTree;
import com.valleylog.farm.FarmSnapshot.QuestData;
import com.valleylog.farm.FarmSnapshot.Skills;
import com.valleylog.farm.FarmSnapshot.ToolsData;

/** 세이브 전체의 진행도. 박물관 기증은 모든 농부가 함께 쓰고, 나머지는 농부마다 따로다. */
public record SaveProgress(
        String gameVersion,
        String farmName,
        GameDate date,
        CollectionProgress museum,
        List<FarmerProgress> farmers,
        /* 모든 농부가 함께 쓴다. 오래된 모드나 1.5 세이브의 데이터면 null. */
        CommunityCenterProgress communityCenter,
        /* 오늘 마을 날씨(sunny, rainy, greenRain, stormy, snowy, windy). 모르면 null. */
        String weather,
        /* 정시 단위의 게임 시각(1400 = 오후 2시). 세이브를 가져왔으면 null. */
        Integer timeOfDay,
        /* 소지품과 상자에 있는 아이템: id → 품질별 개수(일반, 은, 금, 이리듐). 모르면 null. */
        Map<String, List<Integer>> itemsOwned,
        /* 진저섬의 황금 호두. 모든 농부가 함께 쓴다. 모르면 null. */
        GoldenWalnutData goldenWalnuts,
        /* 심은 작물을 종류와 상태별로 묶은 것. 모든 농부가 함께 쓴다. 모르면 null. */
        List<PlantedCrop> crops,
        /* 농장 건물과 로빈의 업그레이드. 모르면 null. */
        BuildingsData buildings,
        UnlockedAreas unlockedAreas,
        /* 과일나무를 종류와 상태별로 묶은 것. 모든 농부가 함께 쓴다. 모르면 null. */
        List<PlantedFruitTree> fruitTrees,
        /* 거대 작물을 종류별로 센 것. 모르면 null. */
        List<GiantCropGroup> giantCrops,
        /* 가진 아이템 중 서버가 모르는(다른 모드의) 아이템의 게임 속 이름. 모르면 null. */
        Map<String, String> itemNames,
        /* itemsOwned를 넣어 둔 곳마다 나눠 센 것. 모르면 null. */
        List<ItemStorage> storages,
        /* 박물관 도서관에 모은 잃어버린 책의 수. 모든 농부가 함께 모은다. 모르면 null. */
        Integer lostBooksFound,
        /* 게임의 물고기 도감에 들지만 카탈로그에 없는(다른 모드의) 물고기: id → 게임 속 이름. 모르면 null(1.14.0까지의 모드, 세이브). */
        Map<String, String> modFish,
        /* 카탈로그에 없는(다른 모드의) 작물. 작물 수익 계산표에 함께 넣는다. 모르면 null(1.14.0까지의 모드, 세이브). */
        List<ModCrop> modCrops,
        /* 이번 계절에 서적상이 오는 날. 모르면 null(1.16.0까지의 모드, 세이브). */
        List<Integer> booksellerDays,
        /* 모은 희귀한 허수아비의 id. 모르면 null(1.17.0까지의 모드). */
        List<String> rarecrows) {

    /** 보관함을 비공개로 돌린 농장을 주인이 아닌 사람에게 보여 줄 때. 상자별 내용과 아이템 이름도 뺀다. */
    public SaveProgress withoutItemsOwned() {
        return new SaveProgress(gameVersion, farmName, date, museum, farmers, communityCenter, weather, timeOfDay, null,
                goldenWalnuts, crops, buildings, unlockedAreas, fruitTrees, giantCrops, null, null, lostBooksFound, modFish, modCrops,
                booksellerDays, rarecrows);
    }

    public record FarmerProgress(
            long uniqueId,
            String name,
            boolean host,
            long money,
            long totalMoneyEarned,
            CollectionProgress fish,
            List<Friendship> friendships,
            CookingProgress cooking,
            /** 오래된 모드가 보낸 데이터면 null. */
            Skills skills,
            /** 한 번 이상 출하한 아이템. 오래된 모드가 보낸 데이터면 null. */
            CollectionProgress shipping,
            /** 한 번 이상 제작한 레시피(완벽 달성에서 세는 기준). 모르면 null. */
            CraftingProgress crafting,
            /** 모험가 길드 목표, 카탈로그 순서. 모르면 null. */
            List<MonsterGoalProgress> monsterGoals,
            /** 직업 id(1 경작인, 4 장인, 5 농경학자 …). 모르면 null. */
            List<Integer> professions,
            /** 얻은 특별 아이템과 능력. 모르면 null(1.7.0까지의 모드). */
            CollectionProgress powers,
            /** 일지에 있는 퀘스트. 모르면 null(1.10.0까지의 모드, 세이브를 가져온 경우). */
            List<QuestData> quests,
            /** 읽은 비밀 쪽지와 일지 조각의 번호. 모르면 null(1.11.0까지의 모드). */
            List<Integer> secretNotes,
            /** 카탈로그 순서. */
            List<AchievementProgress> achievements,
            /** 잡은 적 있는 {@link SaveProgress#modFish()}의 물고기. 그 목록을 모르면 null. */
            List<String> modFishCaught,
            /** 카탈로그에 없는(다른 모드의) 주민의 호감도, 이름순. 위의 하트 합계에는 넣지 않는다. 모르면 null(1.15.0까지의 모드, 세이브). */
            List<Friendship> modFriendships,
            /** 도구 업그레이드 단계. 모르면 null(1.16.0까지의 모드). */
            ToolsData tools,
            /** 마스터리 경험치. 모르면 null(1.17.0까지의 모드, 1.5 세이브). */
            Integer masteryExperience) {

        FarmerProgress withAchievements(List<AchievementProgress> achievements) {
            return new FarmerProgress(uniqueId, name, host, money, totalMoneyEarned, fish, friendships, cooking, skills, shipping, crafting,
                    monsterGoals, professions, powers, quests, secretNotes, achievements, modFishCaught, modFriendships, tools, masteryExperience);
        }
    }

    /**
     * @param achieved 게임이 업적을 줬다. 모르면 null(1.6.0까지의 모드)
     * @param current  지금까지 한 수. 셀 수 없거나 모르면 null
     * @param target   필요한 수. current가 null이면 null
     */
    public record AchievementProgress(String id, Boolean achieved, Long current, Long target) {}

    /** @param knownIds 제작 여부와 관계없이 배운 레시피 */
    public record CraftingProgress(CollectionProgress crafted, List<String> knownIds) {}

    /** @param kills 목표 몬스터를 지금까지 처치한 수 */
    public record MonsterGoalProgress(String id, int kills, int count, boolean complete) {}

    /**
     * @param cooked   한 번 이상 만든 요리(미식가 업적에서 세는 기준)
     * @param knownIds 배운 레시피의 카탈로그 id. 요리한 적이 없을 수도 있다
     */
    public record CookingProgress(CollectionProgress cooked, List<String> knownIds) {}

    public record Friendship(String villagerId, String name, int points, int hearts, int maxHearts) {}
}
