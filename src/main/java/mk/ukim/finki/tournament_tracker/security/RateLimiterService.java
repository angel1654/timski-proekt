package mk.ukim.finki.tournament_tracker.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class RateLimiterService {

    public enum Tier {
        AUTH,
        ACCESS_CODE,
        WRITE,
        READ
    }

    public record RateLimitResult(
            boolean allowed,
            int limit,
            int remaining,
            long retryAfterSeconds
    ) {}

    private static final class TokenBucket {
        private double tokens;
        private long lastRefillNanos;
        private volatile long lastAccessedEpochMs;

        private TokenBucket(int capacity, long nowNanos, long nowEpochMs) {
            this.tokens = capacity;
            this.lastRefillNanos = nowNanos;
            this.lastAccessedEpochMs = nowEpochMs;
        }
    }

    private final ConcurrentHashMap<String, TokenBucket> buckets = new ConcurrentHashMap<>();

    private final boolean enabled;
    private final int authPerMinute;
    private final int accessCodePerMinute;
    private final int writePerMinute;
    private final int readPerMinute;

    public RateLimiterService(
            @Value("${rate-limit.enabled:true}") boolean enabled,
            @Value("${rate-limit.auth-per-minute:15}") int authPerMinute,
            @Value("${rate-limit.access-code-per-minute:20}") int accessCodePerMinute,
            @Value("${rate-limit.write-per-minute:60}") int writePerMinute,
            @Value("${rate-limit.read-per-minute:180}") int readPerMinute
    ) {
        this.enabled = enabled;
        this.authPerMinute = authPerMinute;
        this.accessCodePerMinute = accessCodePerMinute;
        this.writePerMinute = writePerMinute;
        this.readPerMinute = readPerMinute;
    }

    public boolean isEnabled() {
        return enabled;
    }

    public RateLimitResult tryConsume(Tier tier, String clientKey) {
        int capacity = getLimitForTier(tier);
        if (!enabled) {
            return new RateLimitResult(true, capacity, capacity, 0L);
        }

        String bucketKey = tier.name() + ":" + clientKey;
        long nowNanos = System.nanoTime();
        long nowEpochMs = System.currentTimeMillis();

        TokenBucket bucket = buckets.computeIfAbsent(
                bucketKey,
                k -> new TokenBucket(capacity, nowNanos, nowEpochMs)
        );

        double refillRatePerSecond = capacity / 60.0;

        synchronized (bucket) {
            double elapsedSeconds = Math.max(0.0, (nowNanos - bucket.lastRefillNanos) / 1_000_000_000.0);
            if (elapsedSeconds > 0.0) {
                bucket.tokens = Math.min(capacity, bucket.tokens + elapsedSeconds * refillRatePerSecond);
                bucket.lastRefillNanos = nowNanos;
            }
            bucket.lastAccessedEpochMs = nowEpochMs;

            if (bucket.tokens >= 1.0) {
                bucket.tokens -= 1.0;
                int remaining = Math.max(0, (int) Math.floor(bucket.tokens));
                return new RateLimitResult(true, capacity, remaining, 0L);
            }

            double missingTokens = 1.0 - bucket.tokens;
            long retryAfterSeconds = Math.max(1L, (long) Math.ceil(missingTokens / refillRatePerSecond));
            return new RateLimitResult(false, capacity, 0, retryAfterSeconds);
        }
    }

    public int getLimitForTier(Tier tier) {
        return switch (tier) {
            case AUTH -> authPerMinute;
            case ACCESS_CODE -> accessCodePerMinute;
            case WRITE -> writePerMinute;
            case READ -> readPerMinute;
        };
    }

    public void clearAll() {
        buckets.clear();
    }

    @Scheduled(fixedRate = 300_000)
    public void evictStaleBuckets() {
        long staleCutoffMs = Instant.now().minusSeconds(600).toEpochMilli();
        buckets.entrySet().removeIf(entry -> entry.getValue().lastAccessedEpochMs < staleCutoffMs);
    }
}
