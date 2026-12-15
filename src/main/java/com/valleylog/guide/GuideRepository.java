package com.valleylog.guide;

import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface GuideRepository extends JpaRepository<Guide, UUID> {

    /**
     * Newest first. An empty category or pattern matches everything; the pattern is a lower-case LIKE pattern
     * (with {@code \} escaping) matched against the title and the body.
     */
    @Query("""
            select g from Guide g
            where (:category = '' or g.category = :category)
              and (:pattern = '' or lower(g.title) like :pattern escape '\\' or lower(g.body) like :pattern escape '\\')
            order by g.createdAt desc""")
    Page<Guide> search(String category, String pattern, Pageable pageable);
}
