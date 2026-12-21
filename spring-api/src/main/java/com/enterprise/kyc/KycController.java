package com.enterprise.kyc;

import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestTemplate;

@RestController
@RequestMapping("/api/v1")
public class KycController {
    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${AI_SERVICE_URL:http://localhost:8000}")
    private String aiServiceUrl;

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of("status", "ok", "service", "spring-api");
    }

    @GetMapping("/cases")
    public List<Map<String, Object>> cases() {
        Map<String, Object> response = restTemplate.getForObject(
            aiServiceUrl + "/cases",
            Map.class
        );
        if (response == null || response.get("cases") == null) {
            return List.of();
        }
        return (List<Map<String, Object>>) response.get("cases");
    }

    @PostMapping("/cases/analyze")
    public Map<String, Object> analyze(@RequestBody Map<String, String> request) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<Map<String, String>> entity = new HttpEntity<>(request, headers);
        return restTemplate.postForObject(aiServiceUrl + "/analyze", entity, Map.class);
    }
}
