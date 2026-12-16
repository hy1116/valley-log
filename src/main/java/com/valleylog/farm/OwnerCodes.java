package com.valleylog.farm;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Component;

import com.valleylog.SecretTokens;

/**
 * 게임에서 연 브라우저를 농장 주인으로 확인하는 코드. 열쇠를 주소에 넣을 수 없어서, 모드가 열쇠로 인증해 코드를 받고
 * 주소의 {@code #} 뒤에 붙여 연다. 한 번만 쓸 수 있고 금방 만료되어, 주소가 방문 기록에 남아도 쓸모가 없다.
 * 메모리에 두므로 서버가 다시 시작하면 사라지고, 그때는 주인 확인 없이 대시보드만 열린다.
 */
@Component
public class OwnerCodes {

    static final Duration VALID = Duration.ofMinutes(5);

    /** @param keyHash 코드를 만들 때의 열쇠. 그 뒤에 열쇠가 바뀌었으면 코드도 쓸 수 없다 */
    private record Code(String hash, String keyHash, Instant expiresAt) {}

    private final FarmOwners owners;
    private final FarmRepository farms;
    private final Clock clock;
    /** 농장마다 마지막 코드 하나만 둔다. */
    private final Map<UUID, Code> codes = new ConcurrentHashMap<>();

    OwnerCodes(FarmOwners owners, FarmRepository farms, Clock clock) {
        this.owners = owners;
        this.farms = farms;
        this.clock = clock;
    }

    /** @param key 농장의 지금 열쇠. 부르는 쪽에서 확인했다 */
    public String create(UUID farmId, String key) {
        Instant now = clock.instant();
        codes.values().removeIf(code -> !code.expiresAt().isAfter(now));
        String code = SecretTokens.newToken();
        codes.put(farmId, new Code(SecretTokens.hash(code), IngestTokens.hash(key), now.plus(VALID)));
        return code;
    }

    /** 코드를 {@link FarmOwners 주인의 비밀값}으로 바꾼다. 쓸 수 없는 코드면 {@link NotFarmOwnerException}을 던진다. */
    public String redeem(UUID farmId, String code) {
        Code known = codes.get(farmId);
        // remove(key, value)는 한 번만 성공하므로, 같은 코드가 동시에 와도 하나만 통과한다.
        if (known == null || !SecretTokens.matches(code, known.hash()) || !codes.remove(farmId, known)
                || !known.expiresAt().isAfter(clock.instant()) || !isCurrentKey(farmId, known.keyHash())) {
            throw new NotFarmOwnerException();
        }
        return owners.add(farmId);
    }

    private boolean isCurrentKey(UUID farmId, String keyHash) {
        return farms.findByIngestTokenHash(keyHash).map(Farm::getId).filter(farmId::equals).isPresent();
    }
}
