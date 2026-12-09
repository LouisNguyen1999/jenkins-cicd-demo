package com.example.jenkinsdemo.service;

import com.example.jenkinsdemo.dto.EmployeeRequest;
import com.example.jenkinsdemo.exception.EmployeeNotFoundException;
import com.example.jenkinsdemo.repository.EmployeeRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;

class EmployeeServiceTest {
    private EmployeeService service;

    @BeforeEach
    void setUp() { service = new EmployeeService(new EmployeeRepository()); }

    @Test
    void createsAndRetrievesEmployee() {
        var created = service.create(new EmployeeRequest("Taylor Kim", "taylor@example.com", "Platform", new BigDecimal("88000")));
        assertNotNull(created.id());
        assertEquals("Taylor Kim", service.findById(created.id()).name());
    }

    @Test
    void updatesEmployee() {
        var updated = service.update(1L, new EmployeeRequest("Alex Morgan", "alex@example.com", "Platform", new BigDecimal("99000")));
        assertEquals("Platform", updated.department());
        assertEquals(new BigDecimal("99000"), updated.salary());
    }

    @Test
    void missingEmployeeThrowsNotFound() {
        assertThrows(EmployeeNotFoundException.class, () -> service.findById(999L));
    }

    @Test
    void deletesEmployee() {
        service.delete(1L);
        assertThrows(EmployeeNotFoundException.class, () -> service.findById(1L));
    }
}
