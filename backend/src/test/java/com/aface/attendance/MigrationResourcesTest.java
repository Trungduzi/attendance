package com.aface.attendance;

import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;

import java.util.ArrayList;
import java.util.List;
import java.util.TreeMap;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertTrue;

class MigrationResourcesTest {
    @Test
    void versionedMigrationsOnTheRuntimeClasspathHaveUniqueVersions() throws Exception {
        var resources = new PathMatchingResourcePatternResolver()
                .getResources("classpath*:db/migration/V*__*.sql");
        assertTrue(resources.length > 0, "No Flyway migrations found on the runtime classpath");

        var byVersion = new TreeMap<MigrationVersion, List<String>>();
        for (var resource : resources) {
            String filename = resource.getFilename();
            String version = filename.substring(1, filename.indexOf("__"));
            byVersion.computeIfAbsent(MigrationVersion.fromVersion(version), ignored -> new ArrayList<>())
                    .add(resource.getDescription());
        }

        String duplicates = byVersion.entrySet().stream()
                .filter(entry -> entry.getValue().size() > 1)
                .map(entry -> "V" + entry.getKey() + ": " + String.join(", ", entry.getValue()))
                .collect(Collectors.joining(System.lineSeparator()));
        assertTrue(duplicates.isEmpty(), "Duplicate Flyway migration versions:" + System.lineSeparator() + duplicates);
    }
}
