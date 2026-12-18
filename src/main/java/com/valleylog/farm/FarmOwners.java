package com.valleylog.farm;

import java.time.Clock;
import java.time.ZoneOffset;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.valleylog.SecretTokens;

/**
 * 농장 주인으로 확인된 브라우저. 계정이 없어서, 농장 열쇠를 확인한 브라우저에 따로 비밀값을 준다. 이 값으로는
 * 방명록과 목표를 관리하고 농장 이름으로 글을 쓸 수만 있고 농장 데이터는 바꿀 수 없으므로, 브라우저가 열쇠를 보관하지 않아도 된다.
 * 열쇠를 바꾸면 모두 사라진다({@link FarmRepository#removeOwners}).
 */
@Component
public class FarmOwners {

    public static final String TOKEN_HEADER = "X-Farm-Owner";

    /** 농장 하나를 관리할 수 있는 브라우저 수. 넘으면 가장 오래된 것부터 권한을 잃는다. */
    public static final int MAX_OWNERS = 20;

    private final JdbcClient jdbc;
    private final Clock clock;

    FarmOwners(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    /** 브라우저에 줄 비밀값을 만든다. 농장 열쇠는 부르는 쪽에서 확인했다. */
    @Transactional
    public String add(UUID farmId) {
        String token = SecretTokens.newToken();
        jdbc.sql("INSERT INTO farm_owners (token_hash, farm_id, created_at) VALUES (?, ?, ?)")
                .params(SecretTokens.hash(token), farmId, clock.instant().atOffset(ZoneOffset.UTC)).update();
        jdbc.sql("""
                DELETE FROM farm_owners WHERE token_hash IN (
                    SELECT token_hash FROM farm_owners WHERE farm_id = ? ORDER BY created_at DESC OFFSET ?)""")
                .params(farmId, MAX_OWNERS).update();
        return token;
    }

    /** 이 농장 주인의 비밀값이 아니면 {@link NotFarmOwnerException}을 던진다. */
    @Transactional(readOnly = true)
    public void require(UUID farmId, String token) {
        if (!isOwner(farmId, token)) {
            throw new NotFarmOwnerException();
        }
    }

    @Transactional(readOnly = true)
    public boolean isOwner(UUID farmId, String token) {
        return token != null && jdbc.sql("SELECT EXISTS (SELECT 1 FROM farm_owners WHERE token_hash = ? AND farm_id = ?)")
                .params(SecretTokens.hash(token), farmId).query(Boolean.class).single();
    }

    /**
     * 댓글, 공략, 방명록에 글쓴이로 보일 농장 이름. 주인만 쓸 수 있고, 이름은 브라우저가 보내지 않고 농장에서 가져와서
     * 다른 농장인 척할 수 없다. 농장이 데이터를 받은 적이 없으면 {@link FarmWithoutDataException}을 던진다.
     */
    @Transactional(readOnly = true)
    public String writerName(UUID farmId, String token) {
        require(farmId, token);
        return jdbc.sql("""
                SELECT COALESCE(NULLIF(btrim(name), ''), NULLIF(btrim(snapshot ->> 'farmName'), ''), '이름 없는 농장')
                FROM farms WHERE id = ? AND snapshot IS NOT NULL""")
                .param(farmId).query(String.class).optional().orElseThrow(FarmWithoutDataException::new);
    }
}
