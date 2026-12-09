package com.example.jenkinsdemo.dto;

import com.example.jenkinsdemo.entity.Employee;
import java.math.BigDecimal;

public record EmployeeResponse(Long id, String name, String email, String department, BigDecimal salary) {
    public static EmployeeResponse from(Employee employee) {
        return new EmployeeResponse(employee.id(), employee.name(), employee.email(), employee.department(), employee.salary());
    }
}
