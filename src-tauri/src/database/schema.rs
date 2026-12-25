diesel::table! {
    pages (position) {
        position -> BigInt,
        id -> Text,
        document -> Text,
    }
}

diesel::table! {
    plugin_registry (id) {
        id -> Integer,
        manifests -> Text,
    }
}
