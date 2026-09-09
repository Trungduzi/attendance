package com.aface.attendance.repository;

import com.aface.attendance.entity.FaceProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface FaceProfileRepository extends JpaRepository<FaceProfile, UUID> {
}
