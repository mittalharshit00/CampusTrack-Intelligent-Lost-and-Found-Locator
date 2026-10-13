package com.campuslfp.dto.response;

import com.campuslfp.enums.ItemType;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ItemMatchGroup {
    private Long itemId;
    private String itemTitle;
    private ItemType itemType;
    private List<ItemMatchCandidate> matches;
}
