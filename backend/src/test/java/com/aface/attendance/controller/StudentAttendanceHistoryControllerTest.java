package com.aface.attendance.controller;

import com.aface.attendance.service.StudentAttendanceHistoryService;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class StudentAttendanceHistoryControllerTest {
    private final StudentAttendanceHistoryService service = mock(StudentAttendanceHistoryService.class);
    private final MockMvc mvc = MockMvcBuilders.standaloneSetup(new StudentAttendanceHistoryController(service)).build();

    @Test void malformedDateAndClassAndPageReturnBadRequest() throws Exception {
        for (String query : new String[]{"from=not-a-date", "courseClassId=another-student", "page=overflow", "size=99999999999999999"}) {
            mvc.perform(get("/api/student/attendance-history?" + query))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.status").value(400));
        }
        verifyNoInteractions(service);
    }

    @Test void attendanceHistoryIsNeverCachedBySharedClients() throws Exception {
        when(service.list(null, null, null, null, 0, 20)).thenReturn(java.util.Map.of("items", java.util.List.of()));
        mvc.perform(get("/api/student/attendance-history"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"));
        verify(service).list(null, null, null, null, 0, 20);
    }
}
