function action_env_volume(enabled)
{
	if (!history_undo && !history_redo)
	{
		if (action_tl_select_single_type(e_tl_type.ENVIRONMENT))
		{
			tl_value_set_start(action_env_volume, true)
			tl_value_set(e_value.ENV_VOLUME, enabled, false)
			tl_value_set_done()
			return 0
		}

		history_set_var(action_env_volume, env_volume, enabled, false)
	}

	env_volume = enabled
}
