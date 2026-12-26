package com.aface.attendance.controller;

import com.aface.attendance.entity.Teacher;
import com.aface.attendance.repository.CourseClassRepository;
import com.aface.attendance.repository.TeacherRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AdminDirectoryControllerTest {
    @Mock TeacherRepository teachers;
    @Mock CourseClassRepository classes;
    @InjectMocks AdminDirectoryController directory;

    private final Teacher teacher = Teacher.builder().id(UUID.randomUUID()).code("GV01")
            .name("An").phone("0901234567").build();

    @Test void listGroupsClassesByTeacherIncludingFormerAssignments() {
        var other = Teacher.builder().id(UUID.randomUUID()).code("GV02").name("Lan").build();
        var current = Map.<String, Object>of("teacherId", teacher.getId(), "code", "A", "state", "ACTIVE");
        var previous = Map.<String, Object>of("teacherId", teacher.getId(), "code", "B", "state", "COMPLETED");
        when(teachers.findAll()).thenReturn(List.of(teacher, other));
        when(classes.allTeacherAssignments(any())).thenReturn(List.of(current, previous));

        var rows = directory.teacherList().getBody().getData();
        assertEquals("0901234567", rows.getFirst().get("phone"));
        assertEquals(List.of(current, previous), rows.getFirst().get("assignments"));
        assertEquals(2, rows.getFirst().get("classCount"));
        assertNull(rows.getLast().get("phone"));
        assertEquals(List.of(), rows.getLast().get("assignments"));
        verify(classes).allTeacherAssignments(any());
        verifyNoMoreInteractions(classes);
    }

    @Test void profileSupportsUpdatingClearingAndOmittingPhone() {
        var id = teacher.getId();
        when(teachers.findById(id)).thenReturn(Optional.of(teacher));
        directory.updateTeacher(id, Map.of("name", "An", "phone", " 0987654321 "));
        directory.updateTeacher(id, Map.of("name", "An"));
        assertEquals("0987654321", directory.teacher(id).getBody().getData().get("phone"));
        directory.updateTeacher(id, Map.of("name", "An", "phone", "  "));
        assertNull(teacher.getPhone());
    }
}
