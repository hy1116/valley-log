package com.valleylog.comment;

import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CommentRepository extends JpaRepository<Comment, UUID> {

    List<Comment> findByItemTypeAndItemIdOrderByCreatedAtDesc(String itemType, String itemId, Limit limit);
}
