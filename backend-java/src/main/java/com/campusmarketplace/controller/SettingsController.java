package com.campusmarketplace.controller;

import com.campusmarketplace.entity.Setting;
import com.campusmarketplace.service.SettingsService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/admin/settings")
@CrossOrigin(origins = "*")
public class SettingsController {

    private static final Logger logger = LoggerFactory.getLogger(SettingsController.class);
    private static final Pattern DOMAIN_REGEX = Pattern.compile("^[a-z0-9]+([.-][a-z0-9]+)*(\\.[a-z]{2,})+$", Pattern.CASE_INSENSITIVE);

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

            // Basic validation
            List<String> errors = new ArrayList<>();
            if ("site.title".equals(key)) {
                if (!(value instanceof String) || ((String) value).trim().isEmpty()) {
                    errors.add("site.title must be a non-empty string");
                }
            } else if ("auth.allowedDomains".equals(key)) {
                if (!(value instanceof List)) {
                    errors.add("auth.allowedDomains must be an array of domain strings");
                } else {
                    List<?> lst = (List<?>) value;
                    for (Object o : lst) {
                        if (!(o instanceof String) || !DOMAIN_REGEX.matcher((String) o).matches()) {
                            errors.add("Invalid domain: " + String.valueOf(o));
                        }
                    }
                }
            }

            if (!errors.isEmpty()) {
                logger.warn("Invalid settings payload for key {}: {}", key, errors);
                Map<String,Object> resp = new HashMap<>();
                resp.put("message", "Failed to save settings. Please verify the form values.");
                resp.put("errors", errors);
                return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(resp);
            }

            Setting saved = settingsService.saveSetting(key, value, user);
            return ResponseEntity.ok(Collections.singletonMap("key", saved.getKey()));
        } catch (Exception e) {
            logger.error("Failed to save setting {}: {}", key, e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body("Failed to save setting due to server error");
        }
    }

    @PatchMapping("/batch")
    public ResponseEntity<?> batch(@RequestBody Map<String,Object> body, Authentication authentication) {
        Object itemsObj = body.get("items");
        if (!(itemsObj instanceof List)) {
            Map<String,Object> resp = new HashMap<>();
            resp.put("message", "Invalid payload: items must be an array");
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(resp);
        }

        List<?> items = (List<?>) itemsObj;
        String user = authentication != null ? authentication.getName() : "system";
        List<Setting> toSave = new ArrayList<>();
        List<String> errors = new ArrayList<>();

        for (int idx = 0; idx < items.size(); idx++) {
            Object it = items.get(idx);
            if (!(it instanceof Map)) {
                errors.add("Item at index " + idx + " is not an object");
                continue;
            }
            Map<?,?> m = (Map<?,?>) it;
            Object keyObj = m.get("key");
            if (keyObj == null) {
                errors.add("Missing key at index " + idx);
                continue;
            }
            String k = String.valueOf(keyObj);
            Object v = m.get("value");
            if (v == null) {
                errors.add("Null value for key '" + k + "'");
                continue;
            }

            // Key-specific validation
            if ("site.title".equals(k)) {
                if (!(v instanceof String) || ((String) v).trim().isEmpty()) {
                    errors.add("site.title must be a non-empty string");
                    continue;
                }
            } else if ("auth.allowedDomains".equals(k)) {
                if (!(v instanceof List)) {
                    errors.add("auth.allowedDomains must be an array of domain strings");
                    continue;
                }
                List<?> lst = (List<?>) v;
                if (lst.isEmpty()) {
                    errors.add("auth.allowedDomains must contain at least one domain");
                    continue;
                }
                for (Object o : lst) {
                    if (!(o instanceof String) || !DOMAIN_REGEX.matcher((String) o).matches()) {
                        errors.add("Invalid domain for auth.allowedDomains: " + String.valueOf(o));
                    }
                }
                if (!errors.isEmpty()) continue;
            } else if ("site.maintenance".equals(k)) {
                if (!(v instanceof Map)) {
                    errors.add("site.maintenance must be an object with enabled and message");
                    continue;
                }
                Map<?,?> m2 = (Map<?,?>) v;
                Object enabled = m2.get("enabled");
                if (!(enabled instanceof Boolean)) {
                    errors.add("site.maintenance.enabled must be a boolean");
                    continue;
                }
                Object msg = m2.get("message");
                if (msg != null && !(msg instanceof String)) {
                    errors.add("site.maintenance.message must be a string");
                    continue;
                }
            }

            // Serialize to JSON and prepare Setting
            try {
                String json = objectMapper.writeValueAsString(v);
                toSave.add(new Setting(k, json, user));
            } catch (JsonProcessingException jpe) {
                logger.warn("Failed to serialize value for key {}: {}", k, jpe.getMessage());
                errors.add("Failed to serialize value for key '" + k + "'");
            }
        }

        if (!errors.isEmpty()) {
            Map<String,Object> resp = new HashMap<>();
            resp.put("message", "Failed to save settings. Please verify the form values.");
            resp.put("errors", errors);
            logger.warn("Settings batch validation failed: {}", errors);
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(resp);
        }

        try {
            settingsService.batchUpdate(toSave);
            return ResponseEntity.ok().build();
        } catch (Exception e) {
            logger.error("Batch settings update failed: {}", e.getMessage(), e);
            Map<String,Object> resp = new HashMap<>();
            resp.put("message", "Failed to save settings due to server error");
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(resp);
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
