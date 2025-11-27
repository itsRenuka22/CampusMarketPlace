package com.campusmarketplace.service;

import com.campusmarketplace.entity.Setting;
import com.campusmarketplace.entity.SettingAudit;
import com.campusmarketplace.repository.SettingRepository;
import com.campusmarketplace.repository.SettingAuditRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.Map;
import java.util.HashMap;
import java.util.ArrayList;

@Service
@Transactional
public class SettingsService {

    @Autowired
    private SettingRepository settingRepository;

    @Autowired
    private SettingAuditRepository settingAuditRepository;

    @Autowired
    private ObjectMapper objectMapper;

    public List<Setting> getAllSettings() {
        return settingRepository.findAll();
    }

    public Optional<Setting> getSetting(String key) {
        return settingRepository.findById(key);
    }

    public Setting saveSetting(String key, Object value, String updatedBy) {
        try {
            String json = objectMapper.writeValueAsString(value);
            Optional<Setting> existing = settingRepository.findById(key);
            Setting setting = new Setting(key, json, updatedBy);
            Setting saved = settingRepository.save(setting);

            // create audit record
            String oldVal = existing.map(Setting::getValue).orElse(null);
            String op = existing.isPresent() ? "UPDATE" : "CREATE";
            SettingAudit audit = new SettingAudit(key, oldVal, json, updatedBy, java.time.LocalDateTime.now(), op);
            settingAuditRepository.save(audit);

            return saved;
        } catch (Exception ex) {
            throw new RuntimeException("Failed to serialize setting value", ex);
        }
    }

    public void batchUpdate(List<Setting> items) {
        // load existing values for audit
        Map<String, String> existing = new HashMap<>();
        for (Setting s : settingRepository.findAll()) {
            existing.put(s.getKey(), s.getValue());
        }

        List<Setting> saved = settingRepository.saveAll(items);

        // persist audits for each item
        List<SettingAudit> audits = new ArrayList<>();
        for (Setting s : saved) {
            String key = s.getKey();
            String newVal = s.getValue();
            String oldVal = existing.get(key);
            String op = oldVal == null ? "CREATE" : "UPDATE";
            audits.add(new SettingAudit(key, oldVal, newVal, s.getUpdatedBy(), java.time.LocalDateTime.now(), op));
        }
        settingAuditRepository.saveAll(audits);
    }
}
