package com.aura.aurabid.controller;

import com.aura.aurabid.config.OpenApiConfig;
import com.aura.aurabid.entity.User;
import com.aura.aurabid.security.CustomUserDetails;
import com.aura.aurabid.service.ProfileService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
@Tag(name = "User Profiles", description = "Profile management, privacy, preferences, and safe avatar upload")
public class ProfileController {

    private final ProfileService profileService;

    @GetMapping("/me/profile")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Get current user's full profile")
    public ResponseEntity<Map<String, Object>> myProfile(@AuthenticationPrincipal CustomUserDetails currentUser) {
        return ResponseEntity.ok(profileService.getMyProfile(currentUser.getId()));
    }

    @PutMapping("/me/profile")
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Update safe profile fields (roles/IDs/budgets ignored)")
    public ResponseEntity<Map<String, Object>> updateMyProfile(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(profileService.updateMyProfile(currentUser.getId(), body));
    }

    @PostMapping(value = "/me/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
    @Operation(summary = "Upload profile picture (PNG/JPEG/WEBP, max 2 MB, magic-byte validated)")
    public ResponseEntity<Map<String, Object>> uploadAvatar(
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(profileService.uploadAvatar(currentUser.getId(), file));
    }

    @GetMapping("/{userId}/public")
    @Operation(summary = "View public user profile (if privacy setting permits)")
    public ResponseEntity<Map<String, Object>> publicProfile(@PathVariable Long userId) {
        return ResponseEntity.ok(profileService.getPublicProfile(userId));
    }

    @GetMapping("/{userId}/avatar")
    @Operation(summary = "Serve user profile picture")
    public ResponseEntity<byte[]> avatar(@PathVariable Long userId) {
        User user = profileService.getAvatarOwner(userId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(user.getAvatarContentType()))
                .body(user.getAvatarData());
    }
}
