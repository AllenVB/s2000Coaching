package com.s2000coaching.repository;

import java.util.UUID;

/** A row's id and the storage key of its file, without loading the rest of the row. */
public record StoredFileRef(UUID id, String storageKey) {
}
