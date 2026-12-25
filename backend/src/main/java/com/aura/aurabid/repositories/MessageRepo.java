package com.aura.aurabid.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.aura.aurabid.entities.Message;

@Repository
public interface MessageRepo extends JpaRepository<Message, Long> {
}