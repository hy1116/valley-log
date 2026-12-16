package com.valleylog.comment;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import jakarta.persistence.LockModeType;

public interface CommentRepository extends JpaRepository<Comment, UUID> {

    List<Comment> findByItemTypeAndItemIdAndParentIdIsNullOrderByCreatedAtDesc(String itemType, String itemId, Limit limit);

    List<Comment> findByParentIdInOrderByCreatedAt(Collection<UUID> parentIds);

    boolean existsByParentId(UUID parentId);

    /** 답글을 다는 것과 지우는 것이 겹치지 않게 잠근다. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Comment c where c.id = :id")
    Optional<Comment> lock(UUID id);

    @Modifying
    @Query("delete from Comment c where c.itemType = :itemType and c.itemId = :itemId")
    void deleteByItemTypeAndItemId(String itemType, String itemId);

    @Query("select c.itemId, count(c) from Comment c where c.itemType = :itemType and c.itemId in :itemIds and c.deleted = false group by c.itemId")
    List<Object[]> countByItem(String itemType, Collection<String> itemIds);
}
