package com.valleylog.farm;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Full state of a farm at one moment, as sent by the SMAPI mod or read from a save file.
 * This is the wire format of {@code PUT /api/ingest/snapshot}.
 *
 * @param capturedAt   when the state was read in game; newer snapshots replace older ones.
 *                     Optional: the server time is used when missing.
 * @param smapiVersion SMAPI version of the sending game; null for save imports
 * @param mods         SMAPI mods installed on the host's game; null when unknown (save imports, or the
 *                     player turned sharing off)
 * @param installId    id of the mod download that sent this snapshot (shown in the SMAPI console)
 */
public record FarmSnapshot(
        Instant capturedAt,
        @Size(max = 32) String gameVersion,
        @Size(max = 100) String farmName,
        @NotNull @Valid GameDate date,
        @NotEmpty @Size(max = 16) List<@Valid FarmerData> farmers,
        @NotNull @Size(max = 500) Set<@NotBlank @Size(max = 64) String> museumDonations,
        @Size(max = 32) String smapiVersion,
        @Size(max = 1000) List<@Valid InstalledMod> mods,
        @Size(max = 32) String installId) {

    public record InstalledMod(
            @NotBlank @Size(max = 200) String id,
            @Size(max = 200) String name,
            @Size(max = 50) String version,
            @Size(max = 200) String author) {}

    public record GameDate(@Min(1) int year, @NotBlank @Size(max = 16) String season, @Min(1) @Max(28) int day) {}

    /**
     * @param fishCaught           unqualified item id → number caught
     * @param friendshipPoints     villager internal name → friendship points (250 per heart)
     * @param cookingRecipesKnown  names of learned cooking recipes; null when unknown (older clients)
     * @param recipesCooked        unqualified dish id → times cooked; null when unknown (older clients)
     * @param skills               base skill levels (without buffs); null when unknown (older clients)
     */
    public record FarmerData(
            long uniqueId,
            @NotBlank @Size(max = 100) String name,
            boolean host,
            long money,
            long totalMoneyEarned,
            @NotNull @Size(max = 1000) Map<@Size(max = 64) String, Integer> fishCaught,
            @NotNull @Size(max = 1000) Map<@Size(max = 64) String, Integer> friendshipPoints,
            @Size(max = 1000) List<@Size(max = 100) String> cookingRecipesKnown,
            @Size(max = 1000) Map<@Size(max = 64) String, Integer> recipesCooked,
            @Valid Skills skills) {}

    public record Skills(
            @NotNull @Valid Skill farming,
            @NotNull @Valid Skill fishing,
            @NotNull @Valid Skill foraging,
            @NotNull @Valid Skill mining,
            @NotNull @Valid Skill combat,
            @NotNull @Valid Skill luck) {}

    /** @param experience total experience points in the skill */
    public record Skill(@Min(0) @Max(100) int level, @Min(0) int experience) {}

    public FarmSnapshot withCapturedAt(Instant time) {
        return new FarmSnapshot(time, gameVersion, farmName, date, farmers, museumDonations, smapiVersion, mods, installId);
    }
}
