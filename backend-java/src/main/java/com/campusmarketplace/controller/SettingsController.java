package com.campusmarketplace.controller;

import com.campusmarketplace.entity.Setting;
import com.campusmarketplace.service.SettingsService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/admin/settings")
@CrossOrigin(origins = "*")
public class SettingsController {

    @Autowired
    private SettingsService settingsService;

    @Autowired
    private com.campusmarketplace.repository.SettingAuditRepository settingAuditRepository;

    @Autowired
    private ObjectMapper objectMapper;

    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> getAll() {
        List<Setting> list = settingsService.getAllSettings();
        List<Map<String, Object>> out = new ArrayList<>();
        list.forEach(s -> {
            try {
                Object v = objectMapper.readValue(s.getValue(), Object.class);
                Map<String,Object> m = new HashMap<>();
                m.put("key", s.getKey());
                m.put("value", v);
                out.add(m);
            } catch (Exception e) {
                // fallback: return raw string
                Map<String,Object> m = new HashMap<>();
                m.put("key", s.getKey());
                m.put("value", s.getValue());
                out.add(m);
            }
        });
        return ResponseEntity.ok(out);
    }

    @GetMapping("/{key}")
    public ResponseEntity<Object> getByKey(@PathVariable String key) {
        Optional<Setting> maybe = settingsService.getSetting(key);
        if (maybe.isEmpty()) return ResponseEntity.notFound().build();
        Setting s = maybe.get();
        try {
            Object v = objectMapper.readValue(s.getValue(), Object.class);
            return ResponseEntity.ok(v);
        } catch (Exception e) {
            return ResponseEntity.ok(s.getValue());
        }
    }

    @PutMapping("/{key}")
    public ResponseEntity<?> putByKey(@PathVariable String key, @RequestBody Map<String,Object> body, Authentication authentication) {
        try {
            Object value = body.get("value");
            String user = authentication != null ? authentication.getName() : "system";
            Setting saved = settingsService.saveSetting(key, value, user);
            return ResponseEntity.ok(Collections.singletonMap("key", saved.getKey()));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body("Failed to save setting");
        }
    }

    @PatchMapping("/batch")
    public ResponseEntity<?> batch(@RequestBody Map<String,Object> body, Authentication authentication) {
        try {
            Object itemsObj = body.get("items");
            if (!(itemsObj instanceof List)) return ResponseEntity.badRequest().body("Invalid payload");
            List<?> items = (List<?>) itemsObj;
            String user = authentication != null ? authentication.getName() : "system";
            List<Setting> toSave = new ArrayList<>();
            for (Object it : items) {
                if (!(it instanceof Map)) continue;
                Map<?,?> m = (Map<?,?>) it;
                String k = String.valueOf(m.get("key"));
                Object v = m.get("value");
                String json = objectMapper.writeValueAsString(v);
                toSave.add(new Setting(k, json, user));
            }
            settingsService.batchUpdate(toSave);
            return ResponseEntity.ok().build();
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body("Batch update failed");
        }
    }

    @GetMapping("/audit")
    public ResponseEntity<?> getAudit(@RequestParam(name = "key") String key) {
        try {
            List<com.campusmarketplace.entity.SettingAudit> list = settingAuditRepository.findByKeyOrderByChangedAtDesc(key);
            List<Map<String,Object>> out = new ArrayList<>();
            for (com.campusmarketplace.entity.SettingAudit a : list) {
                Map<String,Object> m = new HashMap<>();
                m.put("id", a.getId());
                m.put("key", a.getKey());
                // try to parse JSON values; return raw string on failure
                try {
                    Object oldV = objectMapper.readValue(a.getOldValue() == null ? "null" : a.getOldValue(), Object.class);
                    Object newV = objectMapper.readValue(a.getNewValue() == null ? "null" : a.getNewValue(), Object.class);
                    m.put("oldValue", oldV);
                    m.put("newValue", newV);
                } catch (Exception ex) {
                    m.put("oldValue", a.getOldValue());
                    m.put("newValue", a.getNewValue());
                }
                m.put("changedBy", a.getChangedBy());
                m.put("changedAt", a.getChangedAt());
                m.put("operation", a.getOperation());
                out.add(m);
            }
            return ResponseEntity.ok(out);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body("Failed to read audit");
        }
    }
}
