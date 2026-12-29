package bio.ramo.api.analytics;

import static org.assertj.core.api.Assertions.assertThat;

import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
class AnalyticsServiceConcurrencyTest {

    @Autowired AnalyticsService service;
    @Autowired ViewEventRepository views;
    @Autowired UserRepository users;
    @Autowired PageRepository pages;

    @Test
    void concurrentDuplicateViewDoesNotThrowAndDedups() throws Exception {
        // Página real: a FK view_event.page_id -> page (F-013) exige que o pageId exista.
        User user = users.save(new User("analytics-conc@exemplo.com", "hash", "Conc"));
        UUID pageId = pages.save(new Page(user.getId(), "analytics-conc", "Conc")).getId();
        int threads = 4;
        for (int i = 0; i < 25; i++) {
            String ip = "203.0.113." + i;
            long before = views.count();

            CountDownLatch start = new CountDownLatch(1);
            ExecutorService pool = Executors.newFixedThreadPool(threads);
            List<Future<?>> futures = new ArrayList<>();
            for (int t = 0; t < threads; t++) {
                futures.add(pool.submit(() -> {
                    start.await();
                    service.recordView(pageId, ip, "UA", null);
                    return null;
                }));
            }
            start.countDown();
            for (Future<?> f : futures) {
                f.get(); // relança qualquer exceção lançada dentro de recordView (o 500)
            }
            pool.shutdown();

            // Exatamente 1 view por (visitante, dia), sem 500 na duplicata concorrente.
            assertThat(views.count() - before).isEqualTo(1);
        }
    }
}
