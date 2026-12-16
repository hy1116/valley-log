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
     * Stores a snapshot unless a newer one is already stored. Atomic, so concurrent or
     * out-of-order uploads can never replace newer state with older state.
     *
     * <p>A stored time that is still to come (from before such times were corrected) does not block newer state.
     *
     * @return 1 if stored, 0 if ignored as stale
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

    /** @return 1 the first time, 0 if the farm was already linked */
    @Modifying(clearAutomatically = true)
    @Query(value = "UPDATE farms SET linked_at = :at WHERE id = :id AND linked_at IS NULL", nativeQuery = true)
    int link(@Param("id") UUID id, @Param("at") Instant at);

    /** Whatever the old key was. @return 1 if replaced, 0 if there is no such farm */
    @Modifying(clearAutomatically = true)
    @Query("UPDATE Farm f SET f.ingestTokenHash = :newHash WHERE f.id = :id")
    int resetTokenHash(@Param("id") UUID id, @Param("newHash") String newHash);

    /** Deletes the farm and its history. @return 1 if deleted, 0 if there is no such farm */
    @Modifying(clearAutomatically = true)
    @Query("DELETE FROM Farm f WHERE f.id = :id")
    int deleteFarm(@Param("id") UUID id);

    /** Browsers that were let in with the old key can no longer manage the guestbook. */
    @Modifying(clearAutomatically = true)
    @Query(value = "DELETE FROM guestbook_owners WHERE farm_id = :id", nativeQuery = true)
    void removeGuestbookOwners(@Param("id") UUID id);

    /** @return 1 if replaced, 0 if the old key was not (or no longer) the farm's */
    @Modifying(clearAutomatically = true)
    @Query("UPDATE Farm f SET f.ingestTokenHash = :newHash WHERE f.id = :id AND f.ingestTokenHash = :oldHash")
    int replaceTokenHash(@Param("id") UUID id, @Param("oldHash") String oldHash, @Param("newHash") String newHash);
}
