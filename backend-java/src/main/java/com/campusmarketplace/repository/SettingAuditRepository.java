package com.campusmarketplace.repository;

import com.campusmarketplace.entity.SettingAudit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface SettingAuditRepository extends JpaRepository<SettingAudit, Long> {
    List<SettingAudit> findByKeyOrderByChangedAtDesc(String key);
}
