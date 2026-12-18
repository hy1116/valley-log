package com.valleylog.farm;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.valleylog.farm.FarmSnapshot.InstalledMod;
import com.valleylog.progress.SaveProgress;

/**
 * @param progress     첫 스냅샷이 올 때까지 null
 * @param smapiVersion 모드가 보낸 데이터가 아니면 null
 * @param mods         호스트에 설치된 모드. 모르면 null
 * @param installId    마지막 데이터를 보낸 모드 다운로드. 세이브를 가져왔으면 null
 * @param photo        최신 농장 사진. 아직 없거나 주인이 껐으면 null
 * @param photoOff     주인이 사진을 껐다
 * @param privateSections 주인이 비공개로 돌린 탭({@link PrivateSections}). 주인이 아니면 그 탭의 데이터는 비어 있다
 */
public record FarmView(
        UUID id,
        String name,
        Instant lastCapturedAt,
        Instant lastReceivedAt,
        SaveProgress progress,
        String smapiVersion,
        List<InstalledMod> mods,
        String installId,
        FarmPhotos.Photo photo,
        boolean photoOff,
        List<String> privateSections) {}
