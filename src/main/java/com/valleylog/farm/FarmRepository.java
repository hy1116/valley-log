package com.valleylog.farm;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FarmRepository extends JpaRepository<Farm, UUID> {

    Optional<Farm> findByIngestTokenHash(String ingestTokenHash);

    /**
     * 더 새로운 스냅샷이 저장되어 있지 않으면 저장한다. 원자적이라서 동시에 오거나 순서가 바뀐 업로드가
     * 새 상태를 옛 상태로 바꿀 수 없다.
     *
     * <p>아직 오지 않은 시각으로 저장된 것(그런 시각을 바로잡기 전의 데이터)은 새 상태를 막지 않는다.
     *
     * @return 저장했으면 1, 오래되어 무시했으면 0
     */
    @Modifying(clearAutomatically = true)
    @Query(value = """
            UPDATE farms
               SET snapshot = CAST(:snapshot AS jsonb),
                   snapshot_captured_at = :capturedAt,
                   snapshot_received_at = :receivedAt
             WHERE id = :id
               AND (snapshot_captured_at IS NULL OR snapshot_captured_at <= :capturedAt
                    OR snapshot_captured_at > :receivedAt)
            """, nativeQuery = true)
    int applySnapshot(@Param("id") UUID id,
                      @Param("snapshot") String snapshot,
                      @Param("capturedAt") Instant capturedAt,
                      @Param("receivedAt") Instant receivedAt);

    /** 사이트에 보이는 농장 이름. 아직 데이터를 받지 못한 농장이면 비어 있다. */
    @Query(value = """
            SELECT COALESCE(NULLIF(btrim(name), ''), NULLIF(btrim(snapshot ->> 'farmName'), ''), '이름 없는 농장')
              FROM farms WHERE id = :id AND snapshot IS NOT NULL
            """, nativeQuery = true)
    Optional<String> findNameIfPlayed(@Param("id") UUID id);

    /** @return 처음이면 1, 이미 연동된 농장이면 0 */
    @Modifying(clearAutomatically = true)
    @Query(value = "UPDATE farms SET linked_at = :at WHERE id = :id AND linked_at IS NULL", nativeQuery = true)
    int link(@Param("id") UUID id, @Param("at") Instant at);

    /** 옛 열쇠가 무엇이든 바꾼다. @return 바꿨으면 1, 그런 농장이 없으면 0 */
    @Modifying(clearAutomatically = true)
    @Query("UPDATE Farm f SET f.ingestTokenHash = :newHash WHERE f.id = :id")
    int resetTokenHash(@Param("id") UUID id, @Param("newHash") String newHash);

    /** 농장과 그 기록을 지운다. @return 지웠으면 1, 그런 농장이 없으면 0 */
    @Modifying(clearAutomatically = true)
    @Query("DELETE FROM Farm f WHERE f.id = :id")
    int deleteFarm(@Param("id") UUID id);

    /** 옛 열쇠로 확인한 브라우저는 더 이상 주인으로 보지 않는다. */
    @Modifying(clearAutomatically = true)
    @Query(value = "DELETE FROM farm_owners WHERE farm_id = :id", nativeQuery = true)
    void removeOwners(@Param("id") UUID id);

    /** @return 바꿨으면 1, 옛 열쇠가 이 농장의 것이 아니면(또는 더는 아니면) 0 */
    @Modifying(clearAutomatically = true)
    @Query("UPDATE Farm f SET f.ingestTokenHash = :newHash WHERE f.id = :id AND f.ingestTokenHash = :oldHash")
    int replaceTokenHash(@Param("id") UUID id, @Param("oldHash") String oldHash, @Param("newHash") String newHash);
}
