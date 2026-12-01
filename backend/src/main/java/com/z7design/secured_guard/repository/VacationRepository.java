package com.z7design.secured_guard.repository;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import com.z7design.secured_guard.model.Vacation;
import com.z7design.secured_guard.model.enums.VacationStatus;

@Repository
public interface VacationRepository extends JpaRepository<Vacation, UUID> {
    List<Vacation> findByEmployeeId(UUID employeeId);

    List<Vacation> findByEmployeeIdAndStatus(UUID employeeId, VacationStatus status);

    List<Vacation> findByStartDateBetween(LocalDate startDate, LocalDate endDate);

    List<Vacation> findByStatus(VacationStatus status);

    long countByStatus(VacationStatus status);

    @Query("SELECT DISTINCT v FROM Vacation v LEFT JOIN FETCH v.employee e LEFT JOIN FETCH e.company LEFT JOIN FETCH e.department LEFT JOIN FETCH v.approvedBy WHERE COALESCE(e.deleted, false) = false")
    List<Vacation> findAllWithEmployee();

    @Query("SELECT DISTINCT v FROM Vacation v LEFT JOIN FETCH v.employee e LEFT JOIN FETCH e.company LEFT JOIN FETCH e.department LEFT JOIN FETCH v.approvedBy WHERE COALESCE(e.deleted, false) = false AND v.status = :status")
    List<Vacation> findByStatusWithEmployee(VacationStatus status);

    @org.springframework.data.jpa.repository.Modifying
    @Query("DELETE FROM Vacation v WHERE v.id = :id")
    void deleteByIdDirect(@org.springframework.data.repository.query.Param("id") UUID id);
}