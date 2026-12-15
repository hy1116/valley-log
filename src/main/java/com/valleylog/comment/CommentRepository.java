package com.valleylog.comment;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface CommentRepository extends JpaRepository<Comment, UUID> {

    List<Comment> findByItemTypeAndItemIdOrderByCreatedAtDesc(String itemType, String itemId, Limit limit);

    void deleteByItemTypeAndItemId(String itemType, String itemId);

    @Query("select c.itemId, count(c) from Comment c where c.itemType = :itemType and c.itemId in :itemIds group by c.itemId")
    List<Object[]> countByItem(String itemType, Collection<String> itemIds);
}
