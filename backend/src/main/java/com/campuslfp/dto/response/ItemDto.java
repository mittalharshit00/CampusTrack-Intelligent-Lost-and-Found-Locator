package com.campuslfp.dto.response;

import com.campuslfp.enums.ItemStatus;
import com.campuslfp.enums.ItemType;
import lombok.Data;

import java.time.Instant;

@Data
public class ItemDto {
    private Long id;
    private String title;
    private String description;
    private ItemType type;
    private String category;
    private String tags;
    private String location;
    private String color;
    private String imageUrl;
    private Instant dateReported;
    private ItemStatus status;
    // Admins can set this to mark an item as matched to another
    private Boolean matched;
    // Admins may also clear/set flagged via admin update; regular users flag via
    // dedicated endpoint
    private Boolean flagged;
    // Posted by user id (nullable); kept simple for DTO
    private Long postedBy;
}
