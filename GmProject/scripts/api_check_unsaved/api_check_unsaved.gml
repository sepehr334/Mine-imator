/// @desc Returns whether the open project can be closed.
/// @arg map

function api_check_unsaved(map)
{
	if (project_folder = "" || !project_changed || value_get_real(map[?"discard_changes"], false))
		return true

	api_error("The open project has unsaved changes. Save it first, or set discard_changes")
	return false
}
