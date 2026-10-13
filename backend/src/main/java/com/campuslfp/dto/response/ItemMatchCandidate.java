package com.campuslfp.dto.response;

import com.campuslfp.enums.ItemType;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ItemMatchCandidate {
    private Long targetItemId;
    private String targetItemTitle;
    private ItemType targetType;
    private Integer score;
    private List<String> reasons;
}
