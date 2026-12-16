package com.valleylog.feedback;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface FeedbackRepository extends JpaRepository<Feedback, UUID> {

    List<Feedback> findByReplyTokenHashInOrderByCreatedAtDesc(Collection<String> hashes);
}
