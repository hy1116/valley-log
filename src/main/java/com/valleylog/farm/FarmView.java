package com.valleylog.farm;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.valleylog.farm.FarmSnapshot.InstalledMod;
import com.valleylog.progress.SaveProgress;

/**
 * @param progress     null until the first snapshot arrives
 * @param smapiVersion null unless the data came from the mod
 * @param mods         the host's installed mods; null when unknown
 * @param installId    mod download that sent the latest data; null for save imports
 */
public record FarmView(
        UUID id,
        String name,
        Instant lastCapturedAt,
        Instant lastReceivedAt,
        SaveProgress progress,
        String smapiVersion,
        List<InstalledMod> mods,
        String installId) {}
