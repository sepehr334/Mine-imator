function action_env_volume_height(value, add)
{
	if (!history_undo && !history_redo)
	{
		if (action_tl_select_single_type(e_tl_type.ENVIRONMENT))
		{
			tl_value_set_start(action_env_volume_height, true)
			tl_value_set(e_value.ENV_VOLUME_HEIGHT, value, add)
			tl_value_set_done()
			return 0
		}

		history_set_var(action_env_volume_height, env_volume_height, env_volume_height * add + value, true)
	}

	env_volume_height = env_volume_height * add + value
}
