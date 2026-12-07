package com.example.jenkinsdemo.controller;

import com.example.jenkinsdemo.dto.EmployeeRequest;
import com.example.jenkinsdemo.entity.Employee;
import com.example.jenkinsdemo.service.EmployeeService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import com.example.jenkinsdemo.exception.ApiExceptionHandler;
import com.example.jenkinsdemo.exception.EmployeeNotFoundException;

import java.math.BigDecimal;
import java.util.List;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(EmployeeController.class)
@Import(ApiExceptionHandler.class)
class EmployeeControllerTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper objectMapper;
    @MockBean EmployeeService service;

    @Test
    void listsEmployees() throws Exception {
        when(service.findAll()).thenReturn(List.of(new Employee(1L, "Alex Morgan", "alex@example.com", "Engineering", new BigDecimal("95000"))));
        mvc.perform(get("/api/employees")).andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(1));
    }

    @Test
    void createsEmployee() throws Exception {
        var request = new EmployeeRequest("Taylor Kim", "taylor@example.com", "Platform", new BigDecimal("88000"));
        when(service.create(any())).thenReturn(new Employee(3L, request.name(), request.email(), request.department(), request.salary()));
        mvc.perform(post("/api/employees").contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated()).andExpect(header().exists("Location")).andExpect(jsonPath("$.id").value(3));
    }

    @Test
    void rejectsInvalidRequest() throws Exception {
        mvc.perform(post("/api/employees").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"\",\"email\":\"bad\",\"department\":\"Ops\",\"salary\":-1}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.status").value(400));
        verifyNoInteractions(service);
    }

    @Test
    void returnsNotFoundForUnknownEmployee() throws Exception {
        when(service.findById(123L)).thenThrow(new EmployeeNotFoundException(123L));
        mvc.perform(get("/api/employees/123")).andExpect(status().isNotFound()).andExpect(jsonPath("$.status").value(404));
    }
}
