package com.example.jenkinsdemo.service;

import com.example.jenkinsdemo.dto.EmployeeRequest;
import com.example.jenkinsdemo.entity.Employee;
import com.example.jenkinsdemo.exception.EmployeeNotFoundException;
import com.example.jenkinsdemo.repository.EmployeeRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class EmployeeService {
    private final EmployeeRepository repository;
    public EmployeeService(EmployeeRepository repository) { this.repository = repository; }

    public List<Employee> findAll() { return repository.findAll(); }
    public Employee findById(Long id) { return repository.findById(id).orElseThrow(() -> new EmployeeNotFoundException(id)); }
    public Employee create(EmployeeRequest request) { return repository.save(toEmployee(null, request)); }
    public Employee update(Long id, EmployeeRequest request) {
        findById(id);
        return repository.save(toEmployee(id, request));
    }
    public void delete(Long id) {
        if (!repository.deleteById(id)) throw new EmployeeNotFoundException(id);
    }
    private Employee toEmployee(Long id, EmployeeRequest request) {
        return new Employee(id, request.name().trim(), request.email().trim(), request.department().trim(), request.salary());
    }
}
