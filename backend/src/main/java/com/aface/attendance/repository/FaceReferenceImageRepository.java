package com.aface.attendance.repository;

import com.aface.attendance.entity.FaceReferenceImage;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface FaceReferenceImageRepository extends JpaRepository<FaceReferenceImage, UUID> {}
