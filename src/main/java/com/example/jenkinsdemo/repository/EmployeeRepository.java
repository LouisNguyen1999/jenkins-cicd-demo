package com.example.jenkinsdemo.repository;

import com.example.jenkinsdemo.entity.Employee;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

@Repository
public class EmployeeRepository {
    private final ConcurrentHashMap<Long, Employee> employees = new ConcurrentHashMap<>();
    private final AtomicLong ids = new AtomicLong();

    public EmployeeRepository() {
        save(new Employee(null, "Alex Morgan", "alex.morgan@example.com", "Engineering", new BigDecimal("95000.00")));
        save(new Employee(null, "Jamie Lee", "jamie.lee@example.com", "People", new BigDecimal("72000.00")));
    }

    public List<Employee> findAll() { return employees.values().stream().sorted((a, b) -> a.id().compareTo(b.id())).toList(); }
    public Optional<Employee> findById(Long id) { return Optional.ofNullable(employees.get(id)); }
    public Employee save(Employee employee) {
        Long id = employee.id() == null ? ids.incrementAndGet() : employee.id();
        ids.accumulateAndGet(id, Math::max);
        Employee saved = new Employee(id, employee.name(), employee.email(), employee.department(), employee.salary());
        employees.put(id, saved);
        return saved;
    }
    public boolean deleteById(Long id) { return employees.remove(id) != null; }
}
