package com.aura.aurabid.controllers;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.aura.aurabid.entities.AuctionItem;
import com.aura.aurabid.services.AuctionService;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/auctions")
public class AuctionController {

    @Autowired
    AuctionService auctionService;

    @GetMapping
    public List<AuctionItem> getAllItems() {
        return auctionService.getAllItems();
    }

    @GetMapping("/{id}")
    public Optional<AuctionItem> getOneItem(@PathVariable Long id) {
        return auctionService.getOneItem(id);
    }

    @PostMapping
    public ResponseEntity<Boolean> postNewAuction(@RequestBody AuctionItem auctionItem) {
        boolean isSaved = auctionService.postNewAuction(auctionItem);
        return ResponseEntity.ok(isSaved);
    }

    @GetMapping("/search/{name}")
    public List<AuctionItem> getByItemName(@PathVariable String name) {
        var itemName = name.toLowerCase();
        return auctionService.getByItemName(itemName);
    }

    @GetMapping("/myauctions/{ownerId}")
    public List<AuctionItem> getByItemOwner(@PathVariable int ownerId) {
        return auctionService.getAuctionByOwner(ownerId);
    }
}
