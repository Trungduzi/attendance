package com.aface.attendance.repository;

import com.aface.attendance.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("""
        update User u set u.passwordHash = :hash, u.passwordVersion = u.passwordVersion + 1, u.updatedAt = :now
        where u.id = :id and u.passwordVersion = :version and u.enabled = true
        """)
    int changePassword(UUID id, int version, String hash, java.time.Instant now);

    Optional<User> findByUsername(String username);
    boolean existsByUsername(String username);
    boolean existsByUsernameIn(Collection<String> usernames);
}
