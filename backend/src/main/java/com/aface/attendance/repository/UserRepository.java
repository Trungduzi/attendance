package com.aface.attendance.repository;

import com.aface.attendance.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.Collection;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByUsername(String username);
    boolean existsByUsername(String username);
    boolean existsByUsernameIn(Collection<String> usernames);

    // A second request authenticated with the previous password must not overwrite the first change.
    @Modifying
    @Query("""
            update User u set u.passwordHash = :newHash, u.passwordVersion = u.passwordVersion + 1,
                              u.updatedAt = :now
            where u.id = :id and u.role = 'ADMIN' and u.enabled = true and u.passwordHash = :oldHash
            """)
    int changeAdminPassword(@Param("id") UUID id, @Param("oldHash") String oldHash,
                            @Param("newHash") String newHash, @Param("now") Instant now);
}
