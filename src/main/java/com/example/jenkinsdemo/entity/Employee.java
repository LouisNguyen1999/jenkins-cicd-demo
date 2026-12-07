package com.example.jenkinsdemo.entity;

import java.math.BigDecimal;

public record Employee(Long id, String name, String email, String department, BigDecimal salary) { }
