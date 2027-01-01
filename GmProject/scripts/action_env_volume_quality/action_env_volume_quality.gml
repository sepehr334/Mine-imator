function action_env_volume_quality(value, add)
{
	if (!history_undo && !history_redo)
		history_set_var(action_env_volume_quality, env_volume_quality, env_volume_quality * add + value, true)

	env_volume_quality = env_volume_quality * add + value
}
