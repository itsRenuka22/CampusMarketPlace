package com.campusmarketplace.service;

import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.Set;
import java.util.concurrent.CopyOnWriteArraySet;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

@Service
public class StatsPublisher {

    private final Set<SseEmitter> emitters = new CopyOnWriteArraySet<>();

    @Autowired
    private StatsService statsService;

    private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor();

    public StatsPublisher() {
        // periodic heartbeat push every 15 seconds to keep clients fresh
        scheduler.scheduleAtFixedRate(this::publishCurrentStatsSilently, 15, 15, TimeUnit.SECONDS);
    }

    public SseEmitter subscribe() {
        SseEmitter emitter = new SseEmitter(0L); // no timeout
        emitters.add(emitter);

        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> emitters.remove(emitter));
        emitter.onError((e) -> emitters.remove(emitter));

        // send an immediate snapshot
        publishToEmitter(emitter);
        return emitter;
    }

    public void publishCurrentStatsSilently() {
        try {
            publishCurrentStats();
        } catch (Exception e) {
            // swallow to avoid scheduler termination
        }
    }

    public void publishCurrentStats() {
        // get latest stats and broadcast
        var stats = statsService.getDashboardStats();
        broadcast(stats);
    }

    private void publishToEmitter(SseEmitter emitter) {
        try {
            var stats = statsService.getDashboardStats();
            emitter.send(SseEmitter.event().name("stats").data(stats));
        } catch (IOException e) {
            emitters.remove(emitter);
        } catch (Exception e) {
            emitters.remove(emitter);
        }
    }

    private void broadcast(Object stats) {
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().name("stats").data(stats));
            } catch (Exception e) {
                emitters.remove(emitter);
            }
        }
    }
}
