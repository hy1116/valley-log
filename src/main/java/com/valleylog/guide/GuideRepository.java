package com.valleylog.guide;

import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface GuideRepository extends JpaRepository<Guide, UUID> {

    /**
     * 최신순. 분류나 패턴이 비어 있으면 모두 맞는다. 패턴은 소문자 LIKE 패턴({@code \}로 이스케이프)이고
     * 제목과 본문에 맞춰 본다.
     */
    @Query("""
            select g from Guide g
            where (:category = '' or g.category = :category)
              and (:pattern = '' or lower(g.title) like :pattern escape '\\' or lower(g.body) like :pattern escape '\\')
            order by g.createdAt desc""")
    Page<Guide> search(String category, String pattern, Pageable pageable);
}
